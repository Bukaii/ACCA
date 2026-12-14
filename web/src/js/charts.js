const numberFormat = new Intl.NumberFormat("es-UY", { maximumFractionDigits: 1 });

function contextFor(canvas) {
  if (!canvas) return null;
  const ratio = window.devicePixelRatio || 1;
  const bounds = canvas.getBoundingClientRect();
  const width = Math.max(
    1,
    Math.round(bounds.width || canvas.clientWidth || canvas.parentElement?.clientWidth || 600),
  );
  const height = Number(canvas.dataset.height) || 250;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.maxWidth = "100%";
  canvas.style.minWidth = "0";
  canvas.style.height = height + "px";
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  return { context, width, height };
}

function drawText(context, text, x, y, align = "center") {
  context.textAlign = align;
  context.fillStyle = "#AAB6C8";
  context.font = "13px 'JetBrains Mono', monospace";
  context.fillText(text, x, y);
}

function timelineMetricValue(entry, metric) {
  const keys = {
    kda: ["kda"],
    cs_per_min: ["cs_per_min", "csPerMin"],
    damage_per_min: ["damage_per_min", "damagePerMin"],
  };
  if (metric === "score") {
    const direct = Number(entry.score ?? entry.participant_score);
    if (Number.isFinite(direct)) return direct;
    const kda = Number(entry.kda) || 0;
    const kp = Number(entry.kill_participation_pct) || 0;
    const damage = Number(entry.damage_per_min) || 0;
    const cs = Number(entry.cs_per_min) || 0;
    return Math.max(
      0,
      Math.min(100, Math.round(kda * 7 + kp * 0.25 + Math.min(damage / 100, 20) + Math.min(cs * 2, 18))),
    );
  }
  const raw = keys[metric]?.map((key) => entry[key] ?? entry.averages?.[key] ?? entry.metrics?.[key])
    .find((value) => value !== undefined && value !== null && value !== "");
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function timelineResultLabel(result) {
  if (result === "VICTORIA" || result === "WIN") return "Victoria";
  if (result === "DERROTA" || result === "LOSS") return "Derrota";
  return result || "Resultado no disponible";
}

export function renderTimeline(canvas, series = [], metric = "kda", tooltipElement = null) {
  series = Array.isArray(series) ? series.filter(Boolean) : [];
  const surface = contextFor(canvas);
  if (!surface) return;

  const { context, width, height } = surface;
  const left = 54;
  const right = 22;
  const top = 30;
  const bottom = 42;
  const chartWidth = Math.max(1, width - left - right);
  const chartHeight = Math.max(1, height - top - bottom);
  const metricLabels = {
    kda: "KDA",
    cs_per_min: "CS/m",
    damage_per_min: "Daño/m",
    score: "Score",
  };
  const pointsData = series.map((entry) => ({
    entry,
    value: timelineMetricValue(entry, metric),
  })).filter((item) => item.value !== null);

  canvas.dataset.hasPoints = String(pointsData.length > 0);
  if (!pointsData.length) {
    canvas.removeAttribute("title");
    canvas.__timelinePoints = [];
    canvas.__timelineLabels = [];
    if (tooltipElement) {
      tooltipElement.textContent = "";
      tooltipElement.hidden = true;
    }
    return;
  }

  const values = pointsData.map((item) => item.value);
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  const range = maximum - minimum;
  const padding = range > 0 ? range * 0.2 : Math.max(Math.abs(maximum) * 0.2, 0.5);
  const axisMin = Math.max(0, minimum - padding);
  const axisMax = Math.max(axisMin + 0.5, maximum + padding);
  const axisRange = axisMax - axisMin;
  const points = values.map((value, index) => ({
    x: left + (pointsData.length === 1 ? chartWidth / 2 : (chartWidth * index) / (pointsData.length - 1)),
    y: top + chartHeight - ((value - axisMin) / axisRange) * chartHeight,
  }));

  const tooltipLabels = pointsData.map(({ entry, value }, index) => {
    const matchDate = entry.date_utc
      ? new Date(entry.date_utc).toLocaleDateString("es-UY")
      : "Partida " + (index + 1);
    const champion = entry.champion_name || entry.champion || "Campeón no disponible";
    return matchDate + " · " + metricLabels[metric] + ": " +
      new Intl.NumberFormat("es-UY", { maximumFractionDigits: metric === "score" ? 0 : 2 }).format(value) +
      " · " + champion + " · " + timelineResultLabel(entry.result);
  });

  canvas.title = tooltipLabels.join("\n");
  canvas.__timelinePoints = points;
  canvas.__timelineLabels = tooltipLabels;
  canvas.__timelineTooltipElement = tooltipElement;

  function showNearestPoint(event) {
    const activePoints = canvas.__timelinePoints || [];
    const activeLabels = canvas.__timelineLabels || [];
    if (!activePoints.length) return;
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const nearest = activePoints.reduce((best, point, index) => {
      const distance = Math.abs(point.x - x);
      return distance < best.distance ? { index, distance } : best;
    }, { index: 0, distance: Infinity });
    const label = activeLabels[nearest.index];
    if (!label) return;
    canvas.title = label;
    canvas.setAttribute("aria-label", label);
    const activeTooltip = canvas.__timelineTooltipElement;
    if (activeTooltip) {
      activeTooltip.textContent = label;
      activeTooltip.hidden = false;
    }
  }

  if (!canvas.dataset.timelineTooltip) {
    canvas.dataset.timelineTooltip = "true";
    canvas.addEventListener("pointermove", showNearestPoint);
    canvas.addEventListener("pointerdown", showNearestPoint);
    canvas.addEventListener("click", showNearestPoint);
    canvas.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "mouse" && canvas.__timelineTooltipElement) {
        canvas.__timelineTooltipElement.hidden = true;
      }
    });
  }

  for (let index = 0; index <= 4; index += 1) {
    const value = axisMax - (axisRange * index) / 4;
    const y = top + (chartHeight * index) / 4;
    context.strokeStyle = "rgba(148, 163, 184, 0.16)";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(left, y);
    context.lineTo(width - right, y);
    context.stroke();
    drawText(
      context,
      new Intl.NumberFormat("es-UY", { maximumFractionDigits: metric === "score" ? 0 : 2 }).format(value),
      left - 8,
      y + 3,
      "right",
    );
  }

  const gradient = context.createLinearGradient(0, top, 0, top + chartHeight);
  gradient.addColorStop(0, "rgba(0, 212, 255, 0.16)");
  gradient.addColorStop(1, "rgba(0, 212, 255, 0.015)");
  context.beginPath();
  context.moveTo(points[0].x, top + chartHeight);
  points.forEach((point) => context.lineTo(point.x, point.y));
  context.lineTo(points[points.length - 1].x, top + chartHeight);
  context.closePath();
  context.fillStyle = gradient;
  context.fill();

  context.beginPath();
  points.forEach((point, index) => {
    if (index === 0) {
      context.moveTo(point.x, point.y);
      return;
    }
    const previous = points[index - 1];
    const midpoint = (previous.x + point.x) / 2;
    context.bezierCurveTo(midpoint, previous.y, midpoint, point.y, point.x, point.y);
  });
  context.strokeStyle = "#00D4FF";
  context.lineWidth = 2.5;
  context.lineJoin = "round";
  context.lineCap = "round";
  context.stroke();

  if (points.length === 1) {
    context.save();
    context.setLineDash([4, 4]);
    context.strokeStyle = "rgba(0, 212, 255, 0.3)";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(left, points[0].y);
    context.lineTo(width - right, points[0].y);
    context.stroke();
    context.restore();
  }

  points.forEach((point, index) => {
    context.beginPath();
    context.arc(point.x, point.y, points.length === 1 ? 5 : 4, 0, Math.PI * 2);
    context.fillStyle = "#00D4FF";
    context.fill();
    context.strokeStyle = "#0B111B";
    context.lineWidth = 1.5;
    context.stroke();

    if (points.length === 1) {
      context.font = "700 13px 'JetBrains Mono', monospace";
      context.textAlign = "center";
      context.textBaseline = "bottom";
      context.fillStyle = "#E5E7EB";
      context.fillText(
        new Intl.NumberFormat("es-UY", { maximumFractionDigits: metric === "score" ? 0 : 2 }).format(values[index]),
        point.x,
        Math.max(top + 14, point.y - 10),
      );
      context.textBaseline = "alphabetic";
    } else if (
      index % Math.max(1, Math.ceil(points.length / 8)) === 0 ||
      index === points.length - 1
    ) {
      const entry = pointsData[index].entry;
      const label = entry.date_utc
        ? new Date(entry.date_utc).toLocaleDateString("es-UY", { day: "2-digit", month: "2-digit" })
        : String(index + 1);
      drawText(context, label, point.x, height - 9);
    }
  });
}
export function renderRadar(canvas, playerRadar = [], groupAverages = {}, axisLabels = []) {
  playerRadar = Array.isArray(playerRadar) ? playerRadar.filter(Boolean) : [];
  groupAverages = groupAverages && typeof groupAverages === "object" ? groupAverages : {};
  axisLabels = Array.isArray(axisLabels) ? axisLabels : [];
  const surface = contextFor(canvas);
  if (!surface) return;
  const { context, width, height } = surface;
  const axes = [
    "kda",
    "cs_per_min",
    "gold_per_min",
    "damage_per_min",
    "vision_per_min",
    "kill_participation_pct",
  ];
  const values = new Map(
    (playerRadar || []).map((entry) => [
      String(entry.metric).toLowerCase(),
      Number(entry.value) || 0,
    ]),
  );
  const player = axes.map((key) => values.get(key) || 0);
  const group = axes.map((key) => Number(groupAverages[key]) || 0);
  const maxima = player.map((value, index) => Math.max(value, group[index], 0.01));
  const normalizedPlayer = player.map((value, index) => Math.min(1, value / maxima[index]));
  const normalizedGroup = group.map((value, index) => Math.min(1, value / maxima[index]));
  const centerX = width / 2;
  const centerY = height / 2 + 4;
  const radius = Math.min(width * 0.28, height * 0.32);
  const point = (index, value) => {
    const angle = -Math.PI / 2 + (index * Math.PI) / 3;
    return [centerX + Math.cos(angle) * radius * value, centerY + Math.sin(angle) * radius * value];
  };

  for (let ring = 1; ring <= 4; ring += 1) {
    context.beginPath();
    axes.forEach((axis, index) => {
      const [x, y] = point(index, ring / 4);
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.closePath();
    context.strokeStyle = "#27313F";
    context.stroke();
  }

  function polygon(values, color) {
    context.beginPath();
    values.forEach((value, index) => {
      const [x, y] = point(index, value);
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.closePath();
    context.fillStyle = color;
    context.globalAlpha = 0.15;
    context.fill();
    context.globalAlpha = 1;
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.stroke();
  }

  polygon(normalizedGroup, "#8B5CF6");
  polygon(normalizedPlayer, "#00D4FF");
  axes.forEach((key, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI) / 3;
    drawText(
      context,
      axisLabels[index] || key,
      centerX + Math.cos(angle) * (radius + 22),
      centerY + Math.sin(angle) * (radius + 22),
    );
  });
}
