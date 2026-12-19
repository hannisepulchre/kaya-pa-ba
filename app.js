// equivalents table from article 11, sec. 1 (final rating scale)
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

const STORAGE_KEY = "kaya_pa_ba_inputs_v3";

function gradeToMinPercent(grade) {
  const rounded = Number(grade.toFixed(1));
  if (rounded >= 5.0) return 74;
  const row = GRADE_TABLE.find((r) => r.grade === rounded);
  return row ? row.min : null;
}

function percentToGrade(pct) {
  const rounded = Math.round(pct);
  if (rounded > 100) return 1.0;
  if (rounded <= 74) return 5.0;
  const row = GRADE_TABLE.find((r) => rounded >= r.min && rounded <= r.max);
  return row ? row.grade : 5.0;
}

function calcRequiredExamGrade({
  currentGrade,
  finalWeight,
  targetGrade = 3.0,
  mode = "midterm",
}) {
  const isMidterm = mode === "midterm";
  const examLabel = isMidterm ? "midterm exam" : "final exam";
  const currentPct = gradeToMinPercent(currentGrade);
  const targetPct = gradeToMinPercent(targetGrade);

  // fallback to linear 1.0–5.0 math if a non-table value (e.g. midterm conditional 3.1–3.5) is entered
  if (currentPct === null || targetPct === null) {
    const standingWeight = 1 - finalWeight;
    const required =
      (targetGrade - currentGrade * standingWeight) / finalWeight;
    const rawRounded = Number(required.toFixed(1));
    const conditionalNote =
      currentGrade > 3.0 && currentGrade < 5.0
        ? isMidterm
          ? "using linear fallback for 3.1–3.5 conditional standing."
          : "note: 3.1–3.5 is a midterm-only conditional standing."
        : null;

    if (required < 1.0) {
      return {
        headline: "1.0",
        status: "impossible",
        note: conditionalNote,
      };
    }
    if (required >= 5.0) {
      return {
        headline: "safe",
        status: "locked_in",
        note: conditionalNote,
      };
    }
    if (required > 3.0 && targetGrade <= 3.0 && !isMidterm) {
      return {
        headline: rawRounded.toFixed(1),
        status: "above_passing_cutoff",
        note: conditionalNote || "3.1–3.5 are midterm-only conditional grades.",
      };
    }
    return {
      headline: rawRounded.toFixed(1),
      status: "possible",
      note: conditionalNote,
    };
  }

  // exact percentage math using article 11 equivalents, converted back to decimal grade
  const standingWeight = 1 - finalWeight;
  const requiredPct = (targetPct - currentPct * standingWeight) / finalWeight;
  const reqPctRounded = Math.ceil(requiredPct);

  if (requiredPct <= 0) {
    return {
      headline: "safe",
      status: "locked_in",
      note: `already covered even at 0% on the ${examLabel}.`,
    };
  }

  if (requiredPct > 100) {
    return {
      headline: "1.0",
      status: "impossible",
      note: `above 100% needed on the ${examLabel}.`,
    };
  }

  const mappedGrade = percentToGrade(reqPctRounded).toFixed(1);

  if (reqPctRounded < 75) {
    const isAlreadyAhead = currentGrade <= targetGrade && targetGrade >= 3.0;
    return {
      headline: isAlreadyAhead ? "safe" : mappedGrade,
      status: isAlreadyAhead ? "locked_in" : "above_passing_cutoff",
      note: isAlreadyAhead
        ? `standing is already ahead of ${targetGrade.toFixed(1)}.`
        : `below 3.0 equivalent on the ${examLabel}.`,
    };
  }

  return {
    headline: mappedGrade,
    status: "possible",
    note: null,
  };
}

function getStatusCopy(mode) {
  const term = mode === "midterm" ? "midterm exam" : "final exam";
  return {
    locked_in: {
      label: "safe / locked in",
      message: `you're already on track for your target based on your current standing and ${term} weight.`,
    },
    possible: {
      label: "still possible",
      message: `this is the grade equivalent you need on the ${term} to reach your target.`,
    },
    above_passing_cutoff: {
      label: "borderline",
      message:
        mode === "midterm"
          ? "midterm standing is below the 75% (3.0) equivalent cutoff; check your syllabus."
          : "3.1–3.5 only apply to midterm ratings—final ratings use 1.0–3.0 or 5.0.",
    },
    impossible: {
      label: "out of reach",
      message: `even a 1.0 (98–100%) on the ${term} isn't enough to reach this target.`,
    },
  };
}

const form = document.getElementById("grade-form");
const errorMsg = document.getElementById("error-msg");
const resetBtn = document.getElementById("reset-btn");
const modeBtns = document.querySelectorAll(".mode-btn");
const weightLabel = document.getElementById("exam-weight-label");
const targetLabel = document.getElementById("target-grade-label");
const currentInput = document.getElementById("current-grade");
const weightInput = document.getElementById("final-weight");
const targetInput = document.getElementById("target-grade");
const targetPresetBtns = document.querySelectorAll(".target-preset-btn");
const weightPresetBtns = document.querySelectorAll(".weight-preset-btn");
const resultBox = document.getElementById("result");
const statusBadge = document.getElementById("status-badge");
const requiredGradeEl = document.getElementById("required-grade");
const rawNoteEl = document.getElementById("raw-note");
const resultMessageEl = document.getElementById("result-message");
const meterEl = document.getElementById("readiness-meter");
const copyBtn = document.getElementById("copy-btn");
const copyStatus = document.getElementById("copy-status");

let currentMode = "midterm";

function syncModeUI() {
  const isMidterm = currentMode === "midterm";
  modeBtns.forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.mode === currentMode);
  });
  weightLabel.textContent = isMidterm ? "midterm weight" : "final weight";
  targetLabel.textContent = isMidterm ? "target midterm" : "target final";
}

function showError(message) {
  errorMsg.textContent = message;
  errorMsg.classList.remove("hidden");
  resultBox.classList.add("hidden");
}

function clearError() {
  errorMsg.textContent = "";
  errorMsg.classList.add("hidden");
}

function saveInputs() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        mode: currentMode,
        currentGrade: currentInput.value,
        finalWeight: weightInput.value,
        targetGrade: targetInput.value,
      }),
    );
  } catch {
    // ignore storage quota or private-mode errors
  }
}

function loadInputs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved.mode === "midterm" || saved.mode === "final")
      currentMode = saved.mode;
    if (typeof saved.currentGrade === "string")
      currentInput.value = saved.currentGrade;
    if (typeof saved.finalWeight === "string")
      weightInput.value = saved.finalWeight;
    if (typeof saved.targetGrade === "string" && saved.targetGrade !== "") {
      targetInput.value = saved.targetGrade;
    }
  } catch {
    // ignore malformed saved data
  }
}

function syncPresetActive() {
  const targetVal = parseFloat(targetInput.value);
  const currentTarget = Number.isNaN(targetVal) ? null : targetVal.toFixed(1);
  targetPresetBtns.forEach((btn) => {
    const isMatch =
      currentTarget !== null &&
      parseFloat(btn.dataset.target).toFixed(1) === currentTarget;
    btn.classList.toggle("is-active", isMatch);
  });

  const weightVal = parseFloat(weightInput.value);
  weightPresetBtns.forEach((btn) => {
    const isMatch =
      !Number.isNaN(weightVal) && parseFloat(btn.dataset.weight) === weightVal;
    btn.classList.toggle("is-active", isMatch);
  });
}

modeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    currentMode = btn.dataset.mode;
    syncModeUI();
    clearError();
    copyStatus.classList.add("hidden");
    saveInputs();
  });
});

targetPresetBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    targetInput.value = btn.dataset.target;
    clearError();
    syncPresetActive();
    saveInputs();
  });
});

weightPresetBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    weightInput.value = btn.dataset.weight;
    clearError();
    syncPresetActive();
    saveInputs();
  });
});

[currentInput, weightInput, targetInput].forEach((input) => {
  input.addEventListener("input", () => {
    syncPresetActive();
    saveInputs();
  });
});

loadInputs();
syncModeUI();
syncPresetActive();

resetBtn.addEventListener("click", () => {
  form.reset();
  currentMode = "midterm";
  targetInput.value = "3.0";
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  syncModeUI();
  clearError();
  syncPresetActive();
  copyStatus.classList.add("hidden");
  resultBox.classList.add("hidden");
  if (meterEl) meterEl.dataset.fill = "0";
  currentInput.focus();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  clearError();
  copyStatus.classList.add("hidden");

  const currentGrade = parseFloat(currentInput.value);
  const finalWeightPct = parseFloat(weightInput.value);
  const targetGrade = parseFloat(targetInput.value);
  const examLabel = currentMode === "midterm" ? "midterm exam" : "final exam";

  if (Number.isNaN(currentGrade) || currentGrade < 1.0 || currentGrade > 5.0) {
    return showError("enter a valid current standing between 1.0 and 5.0.");
  }
  if (
    Number.isNaN(finalWeightPct) ||
    finalWeightPct <= 0 ||
    finalWeightPct >= 100
  ) {
    return showError(`enter a valid ${examLabel} weight between 1% and 99%.`);
  }
  if (Number.isNaN(targetGrade) || targetGrade < 1.0 || targetGrade > 5.0) {
    return showError("enter a valid target grade between 1.0 and 5.0.");
  }

  saveInputs();

  const { headline, status, note } = calcRequiredExamGrade({
    currentGrade,
    finalWeight: finalWeightPct / 100,
    targetGrade,
    mode: currentMode,
  });

  const statusCopy = getStatusCopy(currentMode);
  const info = statusCopy[status];
  statusBadge.textContent = info.label;
  statusBadge.className = `badge ${status}`;
  requiredGradeEl.textContent = headline;

  if (note) {
    rawNoteEl.textContent = note;
    rawNoteEl.classList.remove("hidden");
  } else {
    rawNoteEl.textContent = "";
    rawNoteEl.classList.add("hidden");
  }

  resultMessageEl.textContent = info.message;

  if (meterEl) {
    const fillMap = {
      locked_in: "6",
      possible: "4",
      above_passing_cutoff: "2",
      impossible: "1",
    };
    meterEl.dataset.fill = fillMap[status] || "0";
  }

  resultBox.classList.remove("hidden");
});

copyBtn.addEventListener("click", async () => {
  const currentGrade = currentInput.value;
  const finalWeightPct = weightInput.value;
  const targetGrade = targetInput.value;
  const badgeText = statusBadge.textContent.trim();
  const headlineText = requiredGradeEl.textContent.trim();
  const termLabel = currentMode === "midterm" ? "midterm" : "final";

  const summary = [
    `kaya pa ba? (${termLabel}) summary`,
    `standing: ${currentGrade}`,
    `${termLabel} weight: ${finalWeightPct}%`,
    `target: ${targetGrade}`,
    `result: ${headlineText} (${badgeText})`,
  ].join(" | ");

  try {
    await navigator.clipboard.writeText(summary);
    copyStatus.textContent = "copied!";
    copyStatus.classList.remove("hidden");
  } catch {
    copyStatus.textContent = "copy failed";
    copyStatus.classList.remove("hidden");
  }
});
